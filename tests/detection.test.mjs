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

const detection = load("../app/lib/detection.ts");
const metrics = load("../app/lib/metrics.ts");
const id = "6e099004-7a66-48b9-9f8f-044a5192b89d";
const rule = {
  id, nombre: "Monto alto", tipo: "MONTO_MAYOR", parametros: { valor: 10000000 }, severidad: "alta", activa: false,
};

function harness({ role = "ADMINISTRADOR", token = "jwt", rules = [rule], putStatus = 200, postStatus = 201, postOverride = {}, offline = false } = {}) {
  const requests = [], revalidated = [];
  const shared = {
    process: { env: { API_BASE_URL: "http://backend.test" } },
    fetch: async (url, options) => {
      requests.push({ url, options });
      if (offline) throw new Error("offline");
      let status = 200;
      let body;
      if (url.endsWith("/auth/me")) body = { id: "admin-1", email: "person@example.com", rol: role };
      else if (options.method === "POST") {
        status = postStatus;
        body = { id, ...JSON.parse(options.body), ...postOverride };
      } else if (options.method === "PUT") {
        status = putStatus;
        body = url.endsWith("/admin/umbral")
          ? { id: 1, ...JSON.parse(options.body) }
          : { id, ...JSON.parse(options.body), creadoEn: "2026-01-01" };
      } else if (url.endsWith("/admin/reglas")) body = rules;
      else if (url.endsWith("/admin/umbral")) body = { id: 1, umbral: .5 };
      else throw new Error(`Unexpected request ${url}`);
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
  const actions = load("../app/actions/detection.ts", {
    ...shared,
    require: (name) => {
      if (name === "../lib/admin-api") return api;
      if (name === "../lib/detection") return detection;
      if (name === "next/cache") return { revalidatePath: (path) => revalidated.push(path) };
      if (name === "next/navigation") return { redirect: (path) => { throw new Error(`REDIRECT:${path}`); } };
      throw new Error(`Unexpected import ${name}`);
    },
  });
  const config = load("../app/lib/detection-api.ts", {
    ...shared,
    require: (name) => {
      if (name === "server-only") return {};
      if (name === "./admin-api") return api;
      if (name === "./detection") return detection;
      throw new Error(`Unexpected import ${name}`);
    },
  });
  async function invoke(action, fields) {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) form.set(key, value);
    return actions[action]({ status: "idle", message: "" }, form);
  }
  return { invoke, config, requests, revalidated };
}

test("threshold accepts zero, one and comma decimals and sends only a numeric umbral", async () => {
  for (const value of ["0", "1", "0.50", "0,25"]) {
    const { invoke, requests, revalidated } = harness();
    const result = await invoke("saveThreshold", { umbral: value, extra: "ignored" });
    assert.equal(result.status, "success");
    const put = requests.find((request) => request.options.method === "PUT");
    assert.equal(put.url, "http://backend.test/admin/umbral");
    assert.deepEqual(JSON.parse(put.options.body), { umbral: Number(value.replace(",", ".")) });
    assert.equal(put.options.headers.Authorization, "Bearer jwt");
    assert.deepEqual(revalidated, ["/admin/deteccion"]);
  }
});

test("threshold rejects empty, nonnumeric and out-of-range values before mutation", async () => {
  for (const value of ["", " ", "NaN", "Infinity", "-0.1", "1.1", "0x1"]) {
    const { invoke, requests, revalidated } = harness();
    const result = await invoke("saveThreshold", { umbral: value });
    assert.equal(result.status, "error");
    assert.equal(requests.filter((request) => request.options.method === "PUT").length, 0);
    assert.equal(revalidated.length, 0);
  }
});

test("every mutation checks the current administrator role", async () => {
  for (const role of ["USUARIO_FINAL", "OPERADOR"]) {
    for (const action of ["saveThreshold", "toggleRule", "createRule"]) {
      const { invoke, requests } = harness({ role });
      const result = await invoke(action, { umbral: "0.5", id, activa: "true" });
      assert.equal(result.status, "error");
      assert.match(result.message, /administrador/);
      assert.equal(requests.length, 1);
      assert.equal(requests[0].url, "http://backend.test/auth/me");
    }
  }
});

test("missing sessions redirect without reading or changing configuration", async () => {
  const { invoke, requests } = harness({ token: null });
  await assert.rejects(invoke("toggleRule", { id, activa: "true" }), /REDIRECT:\//);
  assert.equal(requests.length, 0);
});

test("rule toggle uses complete canonical PUT fields and ignores forged client parameters", async () => {
  const { invoke, requests, revalidated } = harness({
    rules: [{ ...rule, creadoEn: "2026-01-01", internalMetadata: "not-public" }],
  });
  const result = await invoke("toggleRule", {
    id, activa: "true", nombre: "forged", tipo: "INVALID", severidad: "critica", parametros: '{"valor":1}',
  });
  assert.equal(result.status, "success");
  const put = requests.find((request) => request.options.method === "PUT");
  assert.equal(put.url, `http://backend.test/admin/reglas/${id}`);
  assert.deepEqual(JSON.parse(put.options.body), {
    nombre: rule.nombre, tipo: rule.tipo, parametros: rule.parametros, severidad: rule.severidad, activa: true,
  });
  assert.deepEqual(revalidated, ["/admin/deteccion"]);
});

test("rule toggle accepts only UUIDs and boolean states", async () => {
  for (const fields of [{ id: "../../auth", activa: "true" }, { id, activa: "yes" }]) {
    const { invoke, requests } = harness();
    assert.equal((await invoke("toggleRule", fields)).status, "error");
    assert.equal(requests.length, 1);
  }
});

test("missing rules are not created and unchanged states are not written again", async () => {
  const missing = harness({ rules: [] });
  assert.equal((await missing.invoke("toggleRule", { id, activa: "true" })).status, "error");
  assert.equal(missing.requests.filter((r) => r.options.method === "PUT").length, 0);
  const same = harness({ rules: [{ ...rule, activa: true }] });
  assert.equal((await same.invoke("toggleRule", { id, activa: "true" })).status, "success");
  assert.equal(same.requests.filter((r) => r.options.method === "PUT").length, 0);
});

test("failed or rate-limited mutations are not retried or reported as successful", async () => {
  for (const putStatus of [400, 403, 404, 429, 500]) {
    const { invoke, requests, revalidated } = harness({ putStatus });
    const result = await invoke("toggleRule", { id, activa: "true" });
    assert.equal(result.status, "error");
    assert.equal(requests.filter((r) => r.options.method === "PUT").length, 1);
    assert.equal(revalidated.length, 0);
  }
});

test("rule descriptions follow the API's strict greater-than semantics and supported types", () => {
  assert.match(detection.ruleDescription(rule), /> 10\.000\.000 COP/);
  assert.match(detection.ruleDescription({ ...rule, tipo: "RATIO_PROMEDIO_30D_MAYOR", parametros: { valor: 3 } }), /3 veces.*30 días/);
  assert.match(detection.ruleDescription({ ...rule, tipo: "PRIMERA_CATEGORIA", parametros: {} }), /categoría de comercio/);
});

test("unsupported rules and severity values are rejected, not silently reinterpreted", () => {
  assert.throws(() => detection.parseRule({ ...rule, severidad: "media" }));
  assert.throws(() => detection.parseRule({ ...rule, tipo: "UBICACION_INUSUAL" }));
  assert.throws(() => detection.parseRule({ ...rule, parametros: {} }));
  assert.throws(() => detection.parseThreshold({ umbral: null }));
  assert.throws(() => detection.parseThreshold({ umbral: 1.1 }));
});

test("configuration loads documented endpoints and preserves an empty rule catalog", async () => {
  const { config, requests } = harness({ rules: [] });
  const data = await config.getDetectionConfig("jwt");
  assert.equal(data.threshold, .5);
  assert.equal(data.rules.length, 0);
  assert.deepEqual(requests.map((r) => r.url).sort(), [
    "http://backend.test/admin/reglas", "http://backend.test/admin/umbral",
  ]);
});

const newRule = { nombre: " Monto alto ", tipo: "MONTO_MAYOR", valor: "1000000,50", severidad: "alta", activa: "false" };

test("rule creation posts the exact documented contract, trims the name and refreshes the catalog", async () => {
  const { invoke, requests, revalidated } = harness();
  const result = await invoke("createRule", { ...newRule, id: "forged", actorId: "forged", parametros: '{"other":1}' });
  assert.equal(result.status, "success");
  const post = requests.find((request) => request.options.method === "POST");
  assert.equal(post.url, "http://backend.test/admin/reglas");
  assert.deepEqual(JSON.parse(post.options.body), {
    nombre: "Monto alto", tipo: "MONTO_MAYOR", parametros: { valor: 1000000.5 }, severidad: "alta", activa: false,
  });
  assert.deepEqual(revalidated, ["/admin/deteccion"]);
});

test("creation supports all severities, ratio rules and explicit activation", async () => {
  for (const severidad of ["informativa", "alta", "critica"]) {
    const { invoke, requests } = harness();
    assert.equal((await invoke("createRule", { ...newRule, tipo: "RATIO_PROMEDIO_30D_MAYOR", valor: "2.5", severidad, activa: "true" })).status, "success");
    assert.deepEqual(JSON.parse(requests[1].options.body), {
      nombre: "Monto alto", tipo: "RATIO_PROMEDIO_30D_MAYOR", parametros: { valor: 2.5 }, severidad, activa: true,
    });
  }
});

test("first category sends empty parameters even if a previous numeric value is submitted", async () => {
  const { invoke, requests } = harness();
  assert.equal((await invoke("createRule", { ...newRule, tipo: "PRIMERA_CATEGORIA", valor: "forged" })).status, "success");
  assert.deepEqual(JSON.parse(requests[1].options.body).parametros, {});
});

test("invalid names, enums, numeric parameters and states never create rules", async () => {
  for (const fields of [
    { nombre: "" }, { nombre: " ".repeat(3) }, { nombre: "x".repeat(121) },
    { tipo: "UNKNOWN" }, { tipo: "toString" }, { severidad: "media" }, { severidad: "__proto__" },
    { activa: "on" }, { valor: "" }, { valor: "0" }, { valor: "-1" },
    { valor: "NaN" }, { valor: "Infinity" }, { valor: "1e3" }, { valor: "1.000,50" }, { valor: "9".repeat(400) },
  ]) {
    const { invoke, requests, revalidated } = harness();
    assert.equal((await invoke("createRule", { ...newRule, ...fields })).status, "error");
    assert.equal(requests.filter((request) => request.options.method === "POST").length, 0);
    assert.equal(revalidated.length, 0);
  }
});

test("creation requires a session and never retries uncertain or rejected requests", async () => {
  const missing = harness({ token: null });
  await assert.rejects(missing.invoke("createRule", newRule), /REDIRECT:\//);
  assert.equal(missing.requests.length, 0);
  for (const postStatus of [200, 400, 401, 403, 409, 429, 500]) {
    const { invoke, requests, revalidated } = harness({ postStatus });
    if (postStatus === 401) await assert.rejects(invoke("createRule", newRule), /REDIRECT:\//);
    else assert.equal((await invoke("createRule", newRule)).status, "error");
    assert.equal(requests.filter((request) => request.options.method === "POST").length, 1);
    assert.equal(revalidated.length, 0);
  }
});

test("creation does not confirm mismatched or malformed backend responses", async () => {
  for (const postOverride of [{ id: "invalid" }, { activa: true }, { nombre: "different" }, { parametros: { valor: 1 } }]) {
    const { invoke, revalidated } = harness({ postOverride });
    assert.equal((await invoke("createRule", newRule)).status, "error");
    assert.equal(revalidated.length, 0);
  }
});
