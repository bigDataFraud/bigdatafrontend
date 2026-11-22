import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

// Compile the server module in isolation to mock Next's request-scoped cookie API.
const { outputText } = ts.transpileModule(
  readFileSync(new URL("../app/actions/auth.ts", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
);

async function invoke(action, { fields = {}, responses = [], configured = true, offline = false, captureRedirect = false } = {}) {
  const requests = [];
  const cookies = [];
  const context = {
    exports: {},
    require: (name) => {
      if (name === "next/navigation") return { redirect: (path) => { throw new Error(`REDIRECT:${path}`); } };
      assert.equal(name, "next/headers");
      return { cookies: async () => ({ set: (...args) => cookies.push(args) }) };
    },
    process: { env: configured ? { API_BASE_URL: "http://backend.test/", NODE_ENV: "production" } : {} },
    AbortSignal,
    fetch: async (url, options) => {
      requests.push({ url, options });
      if (offline) throw new Error("offline");
      const response = responses.shift();
      assert.ok(response, "Unexpected API request");
      return new Response(JSON.stringify(response.body), {
        status: response.status ?? 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  };
  vm.runInNewContext(outputText, context);
  const data = new FormData();
  const values = { email: " PERSONA@example.com ", password: "password123456", confirmPassword: "password123456", ...fields };
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  try {
    const result = await context.exports[action]({ status: "idle", message: "" }, data);
    return { result, requests, cookies };
  } catch (error) {
    if (captureRedirect && error.message.startsWith("REDIRECT:")) return { redirectTo: error.message.slice("REDIRECT:".length), requests, cookies };
    throw error;
  }
}

test("registration validates matching passwords before calling the API", async () => {
  const { result, requests } = await invoke("register", { fields: { confirmPassword: "different-password" } });
  assert.equal(result.status, "error");
  assert.match(result.message, /no coinciden/);
  assert.equal(requests.length, 0);
});

test("both actions validate email and password boundaries", async () => {
  for (const action of ["register", "login"]) {
    for (const fields of [{ email: "invalid" }, { email: `${"a".repeat(250)}@example.com` }, { password: "short" }, { password: "x".repeat(129) }]) {
      const { result, requests } = await invoke(action, { fields });
      assert.equal(result.status, "error");
      assert.equal(requests.length, 0);
    }
  }
});

test("registration sends exact API contract, normalizes email and does not create a session", async () => {
  const { result, requests, cookies } = await invoke("register", {
    fields: { fullName: "Laura Torres García", rol: "ADMINISTRADOR" },
    responses: [{ status: 201, body: { id: "user-1", email: "persona@example.com", rol: "USUARIO_FINAL", clienteId: null } }],
  });
  assert.equal(result.status, "success");
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, "http://backend.test/auth/register");
  assert.deepEqual(JSON.parse(requests[0].options.body), { email: "persona@example.com", password: "password123456" });
  assert.equal(cookies.length, 0);
});

test("registration handles duplicate emails and rate limits", async () => {
  for (const [status, pattern] of [[409, /Ya existe/], [429, /Demasiados intentos/]]) {
    const { result } = await invoke("register", { responses: [{ status, body: {} }] });
    assert.equal(result.status, "error");
    assert.match(result.message, pattern);
  }
});

test("registration accepts validation error arrays and hides internal errors", async () => {
  const invalid = await invoke("register", { responses: [{ status: 400, body: { message: ["email: inválido", "password: inválida"] } }] });
  assert.match(invalid.result.message, /email: inválido.*password: inválida/);
  const failed = await invoke("register", { responses: [{ status: 500, body: { message: "internal secret" } }] });
  assert.doesNotMatch(failed.result.message, /internal secret/);
});

test("registration rejects unexpected successful responses", async () => {
  for (const response of [{ status: 200, body: {} }, { status: 201, body: null }]) {
    const { result, cookies } = await invoke("register", { responses: [response] });
    assert.equal(result.status, "error");
    assert.equal(cookies.length, 0);
  }
});

test("actions handle missing configuration and network failure", async () => {
  for (const action of ["register", "login"]) {
    const missing = await invoke(action, { configured: false });
    assert.equal(missing.result.status, "error");
    assert.equal(missing.requests.length, 0);
    const offline = await invoke(action, { offline: true });
    assert.equal(offline.result.status, "error");
    assert.equal(offline.cookies.length, 0);
  }
});

const session = { accessToken: "test-token", expiresIn: 900, tokenType: "Bearer" };

test("login verifies profile before setting the secure HttpOnly cookie", async () => {
  const { redirectTo, requests, cookies } = await invoke("login", {
    captureRedirect: true,
    responses: [{ body: session }, { body: { id: "user-1", email: "persona@example.com", rol: "USUARIO_FINAL" } }],
  });
  assert.equal(redirectTo, "/usuario/transacciones");
  assert.equal(requests[1].url, "http://backend.test/auth/me");
  assert.equal(requests[1].options.headers.Authorization, "Bearer test-token");
  assert.equal(cookies[0][0], "fraude_session");
  assert.equal(cookies[0][2].httpOnly, true);
  assert.equal(cookies[0][2].secure, true);
  assert.equal(cookies[0][2].sameSite, "lax");
  assert.equal(cookies[0][2].maxAge, 900);
});

test("login does not create a cookie for invalid credentials or a rejected profile", async () => {
  for (const responses of [[{ status: 401, body: {} }], [{ body: session }, { status: 401, body: {} }]]) {
    const { result, cookies } = await invoke("login", { responses });
    assert.equal(result.status, "error");
    assert.equal(cookies.length, 0);
  }
});

test("administrator login redirects to the protected metrics page", async () => {
  await assert.rejects(invoke("login", {
    responses: [{ body: session }, { body: { id: "admin-1", email: "admin@example.com", rol: "ADMINISTRADOR" } }],
  }), /REDIRECT:\/admin\/metricas/);
});

test("operator login redirects to the alerts inbox", async () => {
  await assert.rejects(invoke("login", {
    responses: [{ body: session }, { body: { id: "operator-1", email: "operator@example.com", rol: "OPERADOR" } }],
  }), /REDIRECT:\/operador\/alertas/);
});
