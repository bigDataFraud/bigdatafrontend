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

const creation = load("../app/lib/client-creation.ts");
const users = load("../app/lib/users.ts");
const metrics = load("../app/lib/metrics.ts");
const fields = { nombre: " Ana ", apellido: " Ejemplo ", genero: "F", ocupacion: "Docente", fechaNacimiento: "1990-05-20", ciudad: "Bogotá", estado: "Bogotá D.C.", lat: "4.711", long: "-74.0721" };
const form = (overrides = {}) => {
  const data = new FormData();
  for (const [key, value] of Object.entries({ ...fields, ...overrides })) data.set(key, value);
  return data;
};

test("client payload trims text, parses numeric coordinates and selects only the nine contract fields", () => {
  const payload = creation.clientPayload(form({ id: "forged", usuarioId: "forged", rol: "ADMINISTRADOR" }));
  assert.deepEqual(Object.keys(payload).sort(), ["apellido", "ciudad", "estado", "fechaNacimiento", "genero", "lat", "long", "nombre", "ocupacion"]);
  assert.equal(payload.nombre, "Ana");
  assert.equal(payload.apellido, "Ejemplo");
  assert.equal(payload.lat, 4.711);
  assert.equal(payload.long, -74.0721);
});

test("text limits, gender options and real nonfuture dates are enforced", () => {
  for (const override of [{ nombre: "  " }, { apellido: "x".repeat(121) }, { ocupacion: "x".repeat(201) }, { genero: "X" }, { fechaNacimiento: "2026-02-30" }, { fechaNacimiento: "2999-01-01" }]) {
    assert.throws(() => creation.clientPayload(form(override)));
  }
  assert.throws(() => creation.clientPayload(form({ fechaNacimiento: "2026-03-01" }), new Date("2026-03-01T02:00:00Z")));
  assert.equal(creation.colombiaToday(new Date("2026-03-01T02:00:00Z")), "2026-02-28");
});

test("coordinates require actual input, allow zero and enforce geographic ranges", () => {
  for (const override of [{ lat: "" }, { long: " " }, { lat: "90.1" }, { long: "-180.1" }, { lat: "Infinity" }, { long: "NaN" }]) assert.throws(() => creation.clientPayload(form(override)));
  assert.equal(creation.clientPayload(form({ lat: "0", long: "0" })).lat, 0);
  assert.equal(creation.clientPayload(form({ lat: "-90", long: "180" })).long, 180);
});

function harness({ role = "ADMINISTRADOR", token = "jwt", status = 201, offline = false } = {}) {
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
      const body = url.endsWith("/auth/me") ? { id: "admin-1", email: "admin@example.com", rol: role } :
        { id: "33333333-3333-4333-8333-333333333333", ...JSON.parse(options.body) };
      return new Response(JSON.stringify(body), { status: url.endsWith("/auth/me") ? 200 : status, headers: { "Content-Type": "application/json" } });
    },
  });
  const actions = load("../app/actions/clients.ts", {
    require: (name) => {
      if (name === "../lib/admin-api") return api;
      if (name === "../lib/client-creation") return creation;
      if (name === "../lib/users") return users;
      if (name === "next/cache") return { revalidatePath: (path) => revalidated.push(path) };
      if (name === "next/navigation") return { redirect: (path) => { throw new Error(`REDIRECT:${path}`); } };
      throw new Error(`Unexpected import ${name}`);
    },
  });
  return { requests, revalidated, create: (data = form()) => actions.createClient({ status: "idle", message: "" }, data) };
}

test("create client uses POST /admin/clientes with exact body and returns a safe selection, not a claimed assignment", async () => {
  const { create, requests, revalidated } = harness();
  const result = await create(form({ usuarioId: "forged" }));
  assert.equal(result.status, "success");
  assert.equal(result.client.nombre, "Ana");
  assert.equal(result.client.lat, undefined);
  assert.equal(requests[1].url, "http://backend.test/admin/clientes");
  assert.equal(requests[1].options.method, "POST");
  assert.equal(Object.keys(JSON.parse(requests[1].options.body)).length, 9);
  assert.equal(requests.filter((r) => r.options.method === "PATCH").length, 0);
  assert.match(result.message, /Confirma su asignación/);
  assert.deepEqual(revalidated, ["/admin/usuarios"]);
});

test("operators and final users cannot create clients through forged submissions", async () => {
  for (const role of ["OPERADOR", "USUARIO_FINAL"]) {
    const { create, requests } = harness({ role });
    assert.equal((await create()).status, "error");
    assert.equal(requests.length, 1);
  }
});

test("invalid fields are rejected before POST and missing sessions redirect", async () => {
  const invalid = harness();
  assert.equal((await invalid.create(form({ nombre: "" }))).status, "error");
  assert.equal(invalid.requests.length, 1);
  const missing = harness({ token: null });
  await assert.rejects(missing.create(), /REDIRECT:\//);
  assert.equal(missing.requests.length, 0);
});

test("failed or uncertain creations never retry automatically, including an unexpected 200", async () => {
  for (const status of [200, 400, 403, 429, 500]) {
    const { create, requests, revalidated } = harness({ status });
    assert.equal((await create()).status, "error");
    assert.equal(requests.filter((r) => r.options.method === "POST").length, 1);
    assert.equal(revalidated.length, 0);
  }
});
