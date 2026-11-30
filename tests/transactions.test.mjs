import assert from "node:assert/strict";
import { File } from "node:buffer";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

function load(path, context = {}) {
  const { outputText } = ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const sandbox = { exports: {}, AbortSignal, URLSearchParams, FormData, Response, ...context };
  vm.runInNewContext(outputText, sandbox);
  return sandbox.exports;
}

const predictions = load("../app/lib/prediction.ts");
const cases = load("../app/lib/cases.ts", { require: () => predictions });
const transactions = load("../app/lib/transactions.ts", {
  require: (name) => {
    if (name === "./cases") return cases;
    if (name === "./prediction") return predictions;
    throw new Error(`Unexpected import ${name}`);
  },
});
const metrics = load("../app/lib/metrics.ts");
const userId = "11111111-1111-4111-8111-111111111111";
const clientId = "22222222-2222-4222-8222-222222222222";
const merchantId = "33333333-3333-4333-8333-333333333333";
const jobId = "44444444-4444-4444-8444-444444444444";
const caseId = "55555555-5555-4555-8555-555555555555";
const operatorId = "66666666-6666-4666-8666-666666666666";
const merchant = { id: merchantId, nombre: "Tienda", categoria: "shopping_net" };
const transaction = { id: "TX-0000001", clienteId: clientId, comercioId: merchantId, monto: "459900.00", fechaHora: "2026-01-28T12:02:00-05:00",
  categoria: merchant.categoria, canal: "en_linea", origen: "manual", estadoAnalisis: "pendiente", errorAnalisis: null, prediccion: null, caso: null, comercio: merchant };
const openCase = { id: caseId, transaccionId: transaction.id, estado: "Abierto", resolucion: null, comentario: null,
  operadorId: null, revisadoEn: null, creadoEn: "2026-01-28T12:02:01-05:00" };
const closedCase = { ...openCase, estado: "Cerrado", resolucion: "Falso positivo", comentario: "Compra verificada con el cliente",
  operadorId: operatorId, revisadoEn: "2026-01-28T13:00:00-05:00" };

function harness({ role = "USUARIO_FINAL", clienteId = clientId, token = "jwt", mutationStatus = 202, mutationError, current = transaction, offline = false } = {}) {
  const requests = [], revalidated = [];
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
      if (offline) throw new Error("offline");
      let status = 200;
      let body;
      if (url.endsWith("/auth/me")) body = { id: userId, email: "person@example.com", rol: role, clienteId };
      else if (options.method === "POST") {
        status = mutationStatus;
        if (url.endsWith("/reanalizar")) body = { id: current.id, estadoAnalisis: "pendiente" };
        else if (url.endsWith("/importaciones")) body = { id: jobId, estado: "pendiente", total: 2, aceptadas: 1, rechazadas: 1, errores: [{ fila: 3, campo: "cliente_id", motivo: "Cliente no autorizado" }] };
        else body = { ...transaction, ...JSON.parse(options.body), monto: String(JSON.parse(options.body).monto) };
      } else if (url.includes("/comercios?")) body = { items: [merchant], total: 1, page: 1, limit: 20 };
      else if (url.includes("/transacciones?")) body = { items: [current], total: 1, page: 1, limit: 20 };
      else if (url.includes("/importaciones/")) body = { id: jobId, estado: "completada", total: 2, procesadas: 1, rechazadas: 1, errores: [], resultados: { error: 1 } };
      else body = current;
      if (status >= 400 && mutationError) body = mutationError;
      return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...(status === 429 ? { "Retry-After": "45" } : {}) } });
    },
  });
  const transactionsApi = load("../app/lib/transactions-api.ts", {
    require: (name) => {
      if (name === "server-only") return {};
      if (name === "./admin-api") return api;
      if (name === "./transactions") return transactions;
      throw new Error(`Unexpected import ${name}`);
    },
  });
  const errors = load("../app/lib/transaction-errors.ts", {
    require: (name) => name === "server-only" ? {} : api,
  });
  const actions = load("../app/actions/transactions.ts", {
    require: (name) => {
      if (name === "../lib/admin-api") return api;
      if (name === "../lib/transactions") return transactions;
      if (name === "../lib/transactions-api") return transactionsApi;
      if (name === "../lib/transaction-errors") return errors;
      if (name === "next/cache") return { revalidatePath: (path) => revalidated.push(path) };
      if (name === "next/navigation") return { redirect: (path) => { throw new Error(`REDIRECT:${path}`); } };
      throw new Error(`Unexpected import ${name}`);
    },
  });
  async function invoke(action, fields = {}) {
    const form = new FormData();
    if (action === "createTransaction") form.set("canal", "en_linea");
    for (const [key, value] of Object.entries(fields)) form.set(key, value);
    return actions[action]({ status: "idle", message: "" }, form);
  }
  return { api, transactionsApi, errors, invoke, requests, revalidated };
}

test("amount parsing enforces finite, positive COP values, two decimals and the maximum", () => {
  assert.equal(transactions.parseAmount("459900"), 459900);
  assert.equal(transactions.parseAmount("245,80"), 245.8);
  assert.equal(transactions.parseAmount("500000000.00"), 500000000);
  for (const value of ["", "0", "-1", "NaN", "Infinity", "1e3", "500000000.01", "1.234", "459.900,00", null]) assert.equal(transactions.parseAmount(value), null);
});

test("UI result filter maps to the correct API field without mixing state and prediction", () => {
  const pending = new URLSearchParams(transactions.transactionsQueryString(transactions.transactionsQuery({ filtro: "pendiente" })));
  assert.equal(pending.get("estado"), "pendiente");
  assert.equal(pending.get("resultado"), null);
  const clear = new URLSearchParams(transactions.transactionsQueryString(transactions.transactionsQuery({ filtro: "Sin alerta" })));
  assert.equal(clear.get("resultado"), "Sin alerta");
  assert.equal(clear.get("estado"), null);
  assert.equal(clear.get("filtro"), null);
  assert.throws(() => transactions.transactionsQuery({ filtro: "fraude" }));
  assert.throws(() => transactions.transactionsQuery({ desde: "2026-02-30" }));
});

test("pending and error are never displayed as Sin alerta, including a missing prediction", () => {
  assert.equal(transactions.transactionOutcome(transaction), "Pendiente");
  assert.equal(transactions.transactionOutcome({ ...transaction, estadoAnalisis: "error" }), "Error");
  assert.equal(transactions.transactionOutcome({ ...transaction, estadoAnalisis: "analizada" }), "Sin resultado");
  assert.equal(transactions.canRetry({ ...transaction, estadoAnalisis: "error" }), true);
  assert.equal(transactions.canRetry({ ...transaction, estadoAnalisis: "error", prediccion: { resultado: "Sospechosa" } }), false);
});

test("end-user transactions expose only the read-only case verdict and its comment", () => {
  assert.equal(transactions.parseTransaction(transaction).caso, null);
  assert.equal(transactions.caseVerdictLabel(null), "Sin caso");
  assert.equal(transactions.caseVerdictTone(null), "unknown");

  const open = transactions.parseTransaction({ ...transaction, caso: openCase });
  assert.equal(open.caso.estado, "Abierto");
  assert.equal(open.caso.resolucion, null);
  assert.equal(open.caso.comentario, null);
  assert.equal(open.caso.revisadoEn, null);
  assert.equal(transactions.caseVerdictLabel(open.caso), "En revisión");
  assert.equal(transactions.caseVerdictTone(open.caso), "pending");

  const closed = transactions.parseTransaction({ ...transaction, caso: closedCase });
  assert.equal(closed.caso.estado, "Cerrado");
  assert.equal(closed.caso.resolucion, "Falso positivo");
  assert.equal(closed.caso.comentario, "Compra verificada con el cliente");
  assert.equal(closed.caso.revisadoEn, closedCase.revisadoEn);
  assert.equal(transactions.caseVerdictLabel(closed.caso), "Falso positivo");
  assert.equal(transactions.caseVerdictTone(closed.caso), "clear");
  assert.equal(closed.caso.operadorId, undefined);
  assert.equal(closed.caso.id, undefined);
  assert.equal(closed.caso.transaccionId, undefined);

  const fraud = transactions.parseTransaction({ ...transaction, caso: { ...closedCase, resolucion: "Fraude confirmado" } });
  assert.equal(transactions.caseVerdictLabel(fraud.caso), "Fraude confirmado");
  assert.equal(transactions.caseVerdictTone(fraud.caso), "suspicious");
});

test("embedded case verdicts must belong to the transaction and be well formed", () => {
  assert.throws(() => transactions.parseTransaction({ ...transaction, caso: { ...openCase, transaccionId: "TX-0000002" } }));
  assert.throws(() => transactions.parseTransaction({ ...transaction, caso: { ...closedCase, comentario: "" } }));
  assert.throws(() => transactions.parseTransaction({ ...transaction, caso: { ...closedCase, resolucion: "Sin alerta" } }));
  assert.throws(() => transactions.parseTransaction({ ...transaction, caso: undefined }));
});

test("transaction list reads keep the case verdict and comment available", async () => {
  const { transactionsApi } = harness({ current: { ...transaction, caso: closedCase } });
  const page = await transactionsApi.getTransactions("jwt", clientId, transactions.transactionsQuery({}));
  assert.equal(page.items[0].caso.resolucion, "Falso positivo");
  assert.equal(page.items[0].caso.comentario, "Compra verificada con el cliente");
});

test("every final-user operation rejects administrator and operator roles before reading or writing transactions", async () => {
  for (const role of ["ADMINISTRADOR", "OPERADOR"]) {
    for (const action of ["createTransaction", "retryTransaction", "importTransactions"]) {
      const { invoke, requests } = harness({ role });
      assert.equal((await invoke(action, { comercioId: merchantId, monto: "459900", id: transaction.id })).status, "error");
      assert.equal(requests.length, 1);
    }
  }
});

test("an unassociated account cannot register, retry or upload on behalf of a forged client", async () => {
  for (const action of ["createTransaction", "retryTransaction", "importTransactions"]) {
    const { invoke, requests } = harness({ clienteId: null });
    const result = await invoke(action, { clienteId: clientId, comercioId: merchantId, monto: "459900", id: transaction.id });
    assert.equal(result.status, "error");
    assert.match(result.message, /cliente asociado/);
    assert.equal(requests.length, 1);
  }
});

test("create sends only comercioId, numeric monto and the chosen channel", async () => {
  const { invoke, requests, revalidated } = harness();
  const result = await invoke("createTransaction", { comercioId: merchantId, monto: "459900,00", clienteId: userId, fechaHora: "forged", categoria: "forged", canal: "tarjeta" });
  assert.equal(result.status, "success");
  assert.equal(result.transaction.estadoAnalisis, "pendiente");
  assert.equal(result.transaction.fechaHora, transaction.fechaHora);
  const post = requests.find((r) => r.options.method === "POST");
  assert.deepEqual(JSON.parse(post.options.body), { comercioId: merchantId, monto: 459900, canal: "tarjeta" });
  assert.deepEqual(revalidated, ["/usuario/transacciones"]);
});

test("every supported channel is persisted independently from the merchant category", async () => {
  for (const canal of transactions.transactionChannels) {
    const { invoke, requests } = harness();
    const result = await invoke("createTransaction", { comercioId: merchantId, monto: "10", canal });
    assert.equal(result.status, "success");
    assert.equal(result.transaction.canal, canal);
    assert.equal(JSON.parse(requests[1].options.body).canal, canal);
  }
});

test("missing and forged channels are rejected without a transaction POST", async () => {
  for (const canal of ["", "forged", "EN_LINEA"]) {
    const { invoke, requests } = harness();
    assert.equal((await invoke("createTransaction", { comercioId: merchantId, monto: "10", canal })).status, "error");
    assert.equal(requests.filter((r) => r.options.method === "POST").length, 0);
  }
  assert.equal(transactions.isTransactionChannel(null), false);
});

test("400 errors distinguish actual missing association, merchant category and validation failures", async () => {
  for (const [message, expected] of [
    ["CLIENTE_NO_ASOCIADO: contacte al administrador", /Tu cuenta no tiene un cliente asociado/],
    ["Categoría del comercio no permitida", /categoría del comercio seleccionado/],
    [["canal: Invalid option"], /rechazó el canal/],
    [["monto: Máximo dos decimales COP"], /rechazó el monto/],
    [["comercioId: Invalid UUID"], /identificador del comercio/],
    [['Unrecognized key: "canal"'], /no admite el campo canal/],
    ["private backend details", /Este error no confirma que falte/],
  ]) {
    const { invoke, requests } = harness({ mutationStatus: 400, mutationError: { message } });
    const result = await invoke("createTransaction", { comercioId: merchantId, monto: "10", canal: "tarjeta" });
    assert.equal(result.status, "error");
    assert.match(result.message, expected);
    assert.doesNotMatch(result.message, /private backend details/);
    assert.equal(requests.filter((r) => r.options.method === "POST").length, 1);
  }
});

test("invalid amounts, UUIDs and unexpected response status do not produce a confirmed registration", async () => {
  for (const fields of [{ comercioId: "merchant-name", monto: "1" }, { comercioId: merchantId, monto: "1.001" }]) {
    const { invoke, requests } = harness();
    assert.equal((await invoke("createTransaction", fields)).status, "error");
    assert.equal(requests.filter((r) => r.options.method === "POST").length, 0);
  }
  const unexpected = harness({ mutationStatus: 200 });
  assert.equal((await unexpected.invoke("createTransaction", { comercioId: merchantId, monto: "459900" })).status, "error");
});

test("transaction reads never send a client filter and reject unexpected ownership in API responses", async () => {
  const { transactionsApi, requests } = harness();
  await transactionsApi.getTransactions("jwt", clientId, transactions.transactionsQuery({ buscar: "TX-1", filtro: "error" }));
  const url = new URL(requests[0].url);
  assert.equal(url.searchParams.get("clienteId"), null);
  assert.equal(url.searchParams.get("estado"), "error");
  const other = harness({ current: { ...transaction, clienteId: userId } });
  await assert.rejects(other.transactionsApi.getTransaction("jwt", clientId, transaction.id), (error) => error.status === 409);
});

test("retry verifies current ownership and eligibility and POSTs with no body or content type", async () => {
  const current = { ...transaction, estadoAnalisis: "error", errorAnalisis: "ML_TIMEOUT" };
  const { invoke, requests } = harness({ current });
  const result = await invoke("retryTransaction", { id: current.id, extra: "ignored" });
  assert.equal(result.status, "success");
  const post = requests.find((r) => r.options.method === "POST");
  assert.equal(post.url, `http://backend.test/transacciones/${current.id}/reanalizar`);
  assert.equal(post.options.body, undefined);
  assert.equal(post.options.headers["Content-Type"], undefined);
});

test("pending, analyzed and error-with-prediction transactions cannot be reanalyzed", async () => {
  for (const current of [transaction, { ...transaction, estadoAnalisis: "analizada" }, { ...transaction, estadoAnalisis: "error", prediccion: { resultado: "Sospechosa", puntajeRiesgo: .9, versionModelo: "1" } }]) {
    const { invoke, requests } = harness({ current });
    assert.equal((await invoke("retryTransaction", { id: current.id })).status, "error");
    assert.equal(requests.filter((r) => r.options.method === "POST").length, 0);
  }
});

test("CSV upload sends exactly one archivo multipart field without setting Content-Type", async () => {
  const { invoke, requests } = harness();
  const file = new File(["cliente_id,comercio_id,fecha_hora,monto,categoria\n"], "transactions.csv", { type: "text/csv" });
  const result = await invoke("importTransactions", { archivo: file, clienteId: userId, extra: "not-forwarded" });
  assert.equal(result.status, "success");
  const post = requests.find((r) => r.options.method === "POST");
  assert.equal(post.url, "http://backend.test/transacciones/importaciones");
  assert.deepEqual([...post.options.body.keys()], ["archivo"]);
  assert.equal(post.options.headers["Content-Type"], undefined);
  assert.equal(result.receipt.rechazadas, 1);
});

test("CSV upload rejects missing, empty, oversized and non-CSV files before POST", async () => {
  for (const file of [null, new File([], "empty.csv"), new File(["abc"], "data.txt"), new File([new Uint8Array(5 * 1024 * 1024 + 1)], "large.csv")]) {
    const { invoke, requests } = harness();
    assert.equal((await invoke("importTransactions", file ? { archivo: file } : {})).status, "error");
    assert.equal(requests.filter((r) => r.options.method === "POST").length, 0);
  }
});

test("completed import can contain analysis errors and is not reinterpreted as all successful", () => {
  const progress = transactions.parseImportProgress({ id: jobId, estado: "completada", total: 2, procesadas: 1, rechazadas: 1, errores: [], resultados: { error: 1 } });
  assert.equal(progress.resultados.error, 1);
  assert.equal(progress.resultados.analizada, undefined);
  assert.throws(() => transactions.parseImportReceipt({ id: jobId, estado: "pendiente", total: 2, aceptadas: 2, rechazadas: 1, errores: [] }));
});

test("mutations never auto-retry after conflict, throttling, failure or expired session", async () => {
  for (const mutationStatus of [409, 429, 500]) {
    const { invoke, requests } = harness({ mutationStatus });
    assert.equal((await invoke("createTransaction", { comercioId: merchantId, monto: "459900" })).status, "error");
    assert.equal(requests.filter((r) => r.options.method === "POST").length, 1);
  }
  const expired = harness({ mutationStatus: 401 });
  await assert.rejects(expired.invoke("createTransaction", { comercioId: merchantId, monto: "459900" }), /REDIRECT:\//);
});

test("BFF errors preserve Retry-After and disable caching without exposing tokens", async () => {
  const { errors, api } = harness();
  const response = errors.transactionErrorResponse(new api.ApiError(429, "45"));
  assert.equal(response.headers.get("Retry-After"), "45");
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.equal(response.status, 429);
  assert.ok(!(await response.text()).includes("jwt"));
});

test("merchant pagination uses real IDs and backend-derived channel rules", async () => {
  const { transactionsApi, requests } = harness();
  const page = await transactionsApi.getMerchants("jwt", 2, "Tienda");
  assert.equal(page.items[0].id, merchantId);
  assert.equal(requests[0].url, "http://backend.test/comercios?page=2&limit=20&buscar=Tienda");
  assert.equal(transactions.channelForCategory("shopping_net"), "En línea");
  assert.equal(transactions.channelForCategory("shopping_pos"), "Punto de venta");
});
