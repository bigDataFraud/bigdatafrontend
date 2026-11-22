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

const users = load("../app/lib/users.ts");
const metrics = load("../app/lib/metrics.ts");
const adminId = "11111111-1111-4111-8111-111111111111";
const userId = "22222222-2222-4222-8222-222222222222";
const clientId = "33333333-3333-4333-8333-333333333333";
const user = { id: userId, email: "person@example.com", rol: "OPERADOR", activo: true, clienteId: null };

function harness({ role = "ADMINISTRADOR", token = "jwt", mutationStatus = 200, responseUser, offline = false } = {}) {
  const requests = [], revalidated = [];
  const shared = {
    process: { env: { API_BASE_URL: "http://backend.test" } },
    fetch: async (url, options) => {
      requests.push({ url, options });
      if (offline) throw new Error("offline");
      let body;
      let status = 200;
      if (url.endsWith("/auth/me")) body = { id: adminId, email: "admin@example.com", rol: role };
      else if (options.method === "PATCH") {
        status = mutationStatus;
        body = responseUser ?? { ...user, id: url.split("/").pop(), ...JSON.parse(options.body) };
      } else if (options.method === "POST") {
        status = mutationStatus === 200 ? 201 : mutationStatus;
        body = { id: userId, email: JSON.parse(options.body).email, rol: "USUARIO_FINAL", clienteId: null };
      } else if (url.includes("/admin/clientes?")) body = { items: [{ id: clientId, nombre: "Cliente", apellido: "Sintético", lat: 4.6, long: -74 }], total: 1, page: 1, limit: 20 };
      else body = { items: [user], total: 1, page: 1, limit: 20 };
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
  const actions = load("../app/actions/users.ts", {
    ...shared,
    require: (name) => {
      if (name === "../lib/admin-api") return api;
      if (name === "../lib/users") return users;
      if (name === "next/cache") return { revalidatePath: (path) => revalidated.push(path) };
      if (name === "next/navigation") return { redirect: (path) => { throw new Error(`REDIRECT:${path}`); } };
      throw new Error(`Unexpected import ${name}`);
    },
  });
  const usersApi = load("../app/lib/users-api.ts", {
    require: (name) => {
      if (name === "server-only") return {};
      if (name === "./admin-api") return api;
      if (name === "./users") return users;
      throw new Error(`Unexpected import ${name}`);
    },
  });
  async function invoke(action, fields) {
    const form = new FormData();
    for (const [key, value] of Object.entries(fields)) form.set(key, value);
    return actions[action]({ status: "idle", message: "" }, form);
  }
  return { invoke, usersApi, requests, revalidated };
}

test("user search validates pagination and the documented 80-character search limit", () => {
  assert.equal(users.usersQuery({}).page, 1);
  assert.equal(users.usersQuery({ page: "2", buscar: " persona " }).buscar, "persona");
  for (const params of [{ page: "0" }, { page: "-1" }, { page: "1.2" }, { page: ["1", "2"] }, { buscar: "a".repeat(81) }]) {
    assert.throws(() => users.usersQuery(params));
  }
  assert.match(users.usersHref(2, "user@example.com"), /page=2&buscar=user%40example.com/);
});

test("list loads only documented page, limit and email search parameters", async () => {
  const { usersApi, requests } = harness();
  const page = await usersApi.getUsers("jwt", { page: 2, limit: 20, buscar: "person@example.com" });
  assert.equal(page.items[0].email, "person@example.com");
  assert.equal(requests[0].url, "http://backend.test/admin/usuarios?page=2&limit=20&buscar=person%40example.com");
});

test("user parsing does not invent or expose names or internal fields", () => {
  const parsed = users.parseUser({ ...user, nombre: "Not in contract", passwordHash: "secret" });
  assert.equal(parsed.nombre, undefined);
  assert.equal(parsed.passwordHash, undefined);
  assert.throws(() => users.parseUser({ ...user, rol: "SUPERADMIN" }));
  assert.throws(() => users.parseUsersPage({ items: [], total: -1, page: 1, limit: 20 }));
});

test("status PATCH sends only activo, never names, emails, passwords or associations", async () => {
  const { invoke, requests, revalidated } = harness();
  const result = await invoke("updateUser", { id: userId, activo: "false", email: "forged@example.com", nombre: "Forged", clienteId: adminId, password: "password123456" });
  assert.equal(result.status, "success");
  const patch = requests.find((r) => r.options.method === "PATCH");
  assert.equal(patch.url, `http://backend.test/admin/usuarios/${userId}`);
  assert.deepEqual(JSON.parse(patch.options.body), { activo: false });
  assert.equal(patch.options.headers.Authorization, "Bearer jwt");
  assert.deepEqual(revalidated, ["/admin/usuarios"]);
});

test("changing roles requires explicit confirmation and sends the complete role enum", async () => {
  const missing = harness();
  assert.equal((await missing.invoke("updateUser", { id: userId, activo: "true", rol: "ADMINISTRADOR" })).status, "error");
  assert.equal(missing.requests.filter((r) => r.options.method === "PATCH").length, 0);
  const valid = harness();
  assert.equal((await valid.invoke("updateUser", { id: userId, activo: "true", rol: "ADMINISTRADOR", confirmRoleChange: "on" })).status, "success");
  assert.deepEqual(JSON.parse(valid.requests[1].options.body), { activo: true, rol: "ADMINISTRADOR" });
});

test("administrators cannot deactivate or demote themselves, even with forged forms", async () => {
  for (const fields of [{ id: adminId, activo: "false" }, { id: adminId, activo: "true", rol: "OPERADOR", confirmRoleChange: "on" }]) {
    const { invoke, requests } = harness();
    const result = await invoke("updateUser", fields);
    assert.equal(result.status, "error");
    assert.match(result.message, /tu cuenta/);
    assert.equal(requests.length, 1);
  }
});

test("invalid IDs, roles and booleans cannot reach PATCH", async () => {
  for (const fields of [{ id: "../auth", activo: "true" }, { id: userId, activo: "yes" }, { id: userId, activo: "true", rol: "admin" }]) {
    const { invoke, requests } = harness();
    assert.equal((await invoke("updateUser", fields)).status, "error");
    assert.equal(requests.filter((r) => r.options.method === "PATCH").length, 0);
  }
});

const credentials = { email: " NEW@example.com ", password: "password123456", confirmPassword: "password123456" };

test("creation uses registration with only email and password and keeps the administrator session", async () => {
  const { invoke, requests, revalidated } = harness();
  const result = await invoke("createUser", { ...credentials, rol: "ADMINISTRADOR", nombre: "Not sent" });
  assert.equal(result.status, "success");
  const post = requests.find((r) => r.options.method === "POST");
  assert.equal(post.url, "http://backend.test/auth/register");
  assert.deepEqual(JSON.parse(post.options.body), { email: "new@example.com", password: "password123456" });
  assert.equal(requests.filter((r) => r.url.includes("/auth/login")).length, 0);
  assert.deepEqual(revalidated, ["/admin/usuarios"]);
});

test("creation validates email, password limits and confirmation before registering", async () => {
  for (const fields of [{ ...credentials, email: "invalid" }, { ...credentials, password: "short" }, { ...credentials, confirmPassword: "different" }]) {
    const { invoke, requests } = harness();
    assert.equal((await invoke("createUser", fields)).status, "error");
    assert.equal(requests.filter((r) => r.options.method === "POST").length, 0);
  }
});

test("non-administrators cannot create or change users", async () => {
  for (const role of ["USUARIO_FINAL", "OPERADOR"]) {
    for (const action of ["createUser", "updateUser"]) {
      const { invoke, requests } = harness({ role });
      assert.equal((await invoke(action, { ...credentials, id: userId, activo: "false" })).status, "error");
      assert.equal(requests.length, 1);
    }
  }
});

test("missing sessions redirect and rejected writes never revalidate or retry", async () => {
  const missing = harness({ token: null });
  await assert.rejects(missing.invoke("updateUser", { id: userId, activo: "false" }), /REDIRECT:\//);
  for (const mutationStatus of [400, 403, 404, 409, 429, 500]) {
    const { invoke, requests, revalidated } = harness({ mutationStatus });
    assert.equal((await invoke("updateUser", { id: userId, activo: "false" })).status, "error");
    assert.equal(requests.filter((r) => r.options.method === "PATCH").length, 1);
    assert.equal(revalidated.length, 0);
  }
});

test("client catalog uses the documented search and pagination and strips coordinates", async () => {
  const { usersApi, requests } = harness();
  const page = await usersApi.getClients("jwt", { page: 2, limit: 20, buscar: "Cliente" });
  assert.equal(requests[0].url, "http://backend.test/admin/clientes?page=2&limit=20&buscar=Cliente");
  assert.equal(page.items[0].nombre, "Cliente");
  assert.equal(page.items[0].lat, undefined);
  assert.throws(() => users.parseClientsPage({ items: [{ id: "invalid", nombre: "x", apellido: "y" }], total: 1, page: 1, limit: 20 }));
});

test("an administrator can explicitly assign an existing client with a confirmed PATCH", async () => {
  const { invoke, requests, revalidated } = harness({ responseUser: { ...user, rol: "USUARIO_FINAL", clienteId: clientId } });
  const result = await invoke("updateUser", { id: userId, activo: "true", updateClient: "true", clienteId: clientId, confirmClientChange: "on" });
  assert.equal(result.status, "success");
  const patch = requests.find((r) => r.options.method === "PATCH");
  assert.deepEqual(JSON.parse(patch.options.body), { activo: true, clienteId: clientId });
  assert.deepEqual(revalidated, ["/admin/usuarios"]);
});

test("removing an association sends explicit null rather than an empty UUID", async () => {
  const { invoke, requests } = harness({ responseUser: { ...user, rol: "USUARIO_FINAL", clienteId: null } });
  const result = await invoke("updateUser", { id: userId, activo: "true", updateClient: "true", clienteId: "", confirmClientChange: "on" });
  assert.equal(result.status, "success");
  assert.deepEqual(JSON.parse(requests[1].options.body), { activo: true, clienteId: null });
});

test("conversion to final user and client assignment are saved together, after both confirmations", async () => {
  const { invoke, requests } = harness();
  const result = await invoke("updateUser", { id: userId, activo: "true", rol: "USUARIO_FINAL", confirmRoleChange: "on",
    updateClient: "true", clienteId: clientId, confirmClientChange: "on" });
  assert.equal(result.status, "success");
  assert.deepEqual(JSON.parse(requests[1].options.body), { activo: true, rol: "USUARIO_FINAL", clienteId: clientId });
});

test("association requires an explicit change marker, valid UUID and separate confirmation", async () => {
  for (const fields of [
    { updateClient: "true", clienteId: "invalid", confirmClientChange: "on" },
    { updateClient: "true", clienteId: clientId },
    { updateClient: "true", confirmClientChange: "on" },
    { updateClient: "invalid", clienteId: clientId, confirmClientChange: "on" },
  ]) {
    const { invoke, requests } = harness();
    assert.equal((await invoke("updateUser", { id: userId, activo: "true", ...fields })).status, "error");
    assert.equal(requests.filter((r) => r.options.method === "PATCH").length, 0);
  }
});

test("associating to an administrator or to the current administrator account is rejected", async () => {
  for (const fields of [
    { id: adminId },
    { id: userId, rol: "ADMINISTRADOR", confirmRoleChange: "on" },
    { id: userId, rol: "OPERADOR", confirmRoleChange: "on" },
  ]) {
    const { invoke, requests } = harness();
    assert.equal((await invoke("updateUser", { activo: "true", updateClient: "true", clienteId: clientId, confirmClientChange: "on", ...fields })).status, "error");
    assert.equal(requests.filter((r) => r.options.method === "PATCH").length, 0);
  }
});

test("duplicate one-to-one associations are reported clearly without retries", async () => {
  const { invoke, requests, revalidated } = harness({ mutationStatus: 409 });
  const result = await invoke("updateUser", { id: userId, activo: "true", updateClient: "true", clienteId: clientId, confirmClientChange: "on" });
  assert.equal(result.status, "error");
  assert.match(result.message, /ya está asociado a otro usuario/);
  assert.equal(requests.filter((r) => r.options.method === "PATCH").length, 1);
  assert.equal(revalidated.length, 0);
});

test("final users and operators cannot submit a forged assignment form", async () => {
  for (const role of ["USUARIO_FINAL", "OPERADOR"]) {
    const { invoke, requests } = harness({ role });
    assert.equal((await invoke("updateUser", { id: userId, activo: "true", updateClient: "true", clienteId: clientId, confirmClientChange: "on" })).status, "error");
    assert.equal(requests.length, 1);
  }
});
