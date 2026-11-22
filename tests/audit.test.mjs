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

const audit = load("../app/lib/audit.ts");
const metrics = load("../app/lib/metrics.ts");
const admin = { id: "11111111-1111-4111-8111-111111111111", email: "admin@example.com" };
const entry = {
  id: "298fa3ab-97ac-434a-8569-072fc361c449", actor: admin.id, accion: "umbral.configuracion",
  elemento: "configuracion:1", fecha: "2026-01-24T10:42:00-05:00", detalles: { umbral: .75 },
};

test("audit defaults to today's events in Colombia, not the server's date", () => {
  const query = audit.auditQuery({}, new Date("2026-03-01T02:00:00Z"));
  assert.equal(query.desde, "2026-02-28");
  assert.equal(query.hasta, "2026-02-28");
  assert.equal(query.limit, 20);
});

test("audit allows omitted bounds and ranges longer than 31 days", () => {
  const open = audit.auditQuery({ desde: "", hasta: "", buscar: " TX-1 " });
  assert.equal(open.desde, "");
  assert.equal(open.hasta, "");
  assert.equal(open.buscar, "TX-1");
  assert.equal(audit.auditQuery({ desde: "2026-01-01", hasta: "2026-12-31" }).hasta, "2026-12-31");
  assert.equal(audit.auditQuery({ desde: "2026-01-01" }).hasta, "");
});

test("audit rejects invalid dates, inverted ranges, repeated params and unsafe pages", () => {
  for (const params of [
    { desde: "2026-02-30", hasta: "2026-03-01" }, { desde: "2026-03-02", hasta: "2026-03-01" },
    { page: "0" }, { page: "1.5" }, { page: "9007199254740992" }, { desde: ["2026-01-01"] },
    { buscar: "x".repeat(81) },
  ]) assert.throws(() => audit.auditQuery(params));
});

test("pagination retains empty dates and global filters without resetting to today", () => {
  const query = audit.auditQuery({ desde: "", hasta: "", buscar: "TX-1" });
  const href = new URL(audit.auditHref(2, query), "http://frontend.test");
  assert.equal(href.searchParams.get("page"), "2");
  assert.equal(href.searchParams.get("desde"), "");
  assert.equal(href.searchParams.get("hasta"), "");
  assert.equal(href.searchParams.get("buscar"), "TX-1");
});

test("action labels preserve unknown events and never reinterpret them as known actions", () => {
  assert.equal(audit.actionPresentation("umbral.configuracion").label, "Cambio de umbral");
  assert.equal(audit.actionPresentation("new.event").label, "new.event");
  assert.equal(audit.actionPresentation("__proto__").label, "__proto__");
});

test("actors resolve only the verified current identity and preserve system and other IDs", () => {
  assert.equal(audit.actorLabel(admin.id, admin), admin.email);
  assert.equal(audit.actorLabel("sistema", admin), "sistema");
  assert.equal(audit.actorLabel("another-user-id", admin), "another-user-id");
});

test("local actor and action filters only return matching entries from the loaded page", () => {
  const events = [entry, { ...entry, id: "other", actor: "sistema", accion: "transaccion.analisis" }];
  assert.equal(audit.filterAuditPage(events, "", "").length, 2);
  assert.equal(audit.filterAuditPage(events, "sistema", "")[0].accion, "transaccion.analisis");
  assert.equal(audit.filterAuditPage(events, "sistema", "umbral.configuracion").length, 0);
});

test("parsing preserves actual details without fabricating previous threshold values", () => {
  const result = audit.parseAuditPage({ items: [entry], total: 1, page: 1, limit: 20 });
  assert.equal(result.items[0].detalles.umbral, .75);
  assert.equal(result.items[0].detalles.anterior, undefined);
  assert.throws(() => audit.parseAuditPage({ items: [{ ...entry, fecha: "invalid" }], total: 1, page: 1, limit: 20 }));
  assert.throws(() => audit.parseAuditPage({ items: [entry], total: -1, page: 1, limit: 20 }));
  assert.equal(audit.parseAuditPage({ items: [], total: 0, page: 1, limit: 20 }).items.length, 0);
});

function harness({ role = "ADMINISTRADOR", token = "jwt", status = 200 } = {}) {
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
      const body = url.endsWith("/auth/me") ? { ...admin, rol: role } : { items: [entry], total: 1, page: 1, limit: 20 };
      return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
    },
  });
  const auditApi = load("../app/lib/audit-api.ts", {
    require: (name) => {
      if (name === "server-only") return {};
      if (name === "./admin-api") return api;
      if (name === "./audit") return audit;
      throw new Error(`Unexpected import ${name}`);
    },
  });
  return { api, auditApi, requests };
}

test("API audit requests are read-only and include only documented filters", async () => {
  const { api, auditApi, requests } = harness();
  const session = await api.requireAdministrator();
  const query = audit.auditQuery({ desde: "2026-01-24", hasta: "2026-01-24", buscar: "configuracion:1", actor: "ignored", accion: "ignored" });
  await auditApi.getAudit(session.token, query);
  const request = requests[1];
  const url = new URL(request.url);
  assert.equal(url.pathname, "/admin/auditoria");
  assert.deepEqual([...url.searchParams.keys()].sort(), ["buscar", "desde", "hasta", "limit", "page"]);
  assert.equal(request.options.method, "GET");
  assert.equal(request.options.headers.Authorization, "Bearer jwt");
  assert.equal(request.options.body, undefined);
  assert.equal(request.options.cache, "no-store");
});

test("unauthenticated users, operators and final users fail the guard before reading audit events", async () => {
  for (const options of [{ token: null }, { role: "OPERADOR" }, { role: "USUARIO_FINAL" }, { status: 401 }]) {
    const { api, requests } = harness(options);
    await assert.rejects(api.requireAdministrator(), (error) => [401, 403].includes(error.status));
    assert.equal(requests.filter((r) => r.url.includes("/admin/auditoria")).length, 0);
  }
});

test("audit failures are not silently shown as an empty register", async () => {
  const { auditApi } = harness({ status: 500 });
  await assert.rejects(auditApi.getAudit("jwt", audit.auditQuery({ desde: "", hasta: "" })));
});

test("table escapes details, formats Colombia time and does not invent an old threshold", () => {
  const icons = load("../app/ui/app-icon.tsx", { require });
  const table = load("../app/ui/admin/audit-table.tsx", {
    require: (name) => {
      if (name === "../../lib/audit") return audit;
      if (name === "../app-icon") return icons;
      return require(name);
    },
  });
  const html = renderToStaticMarkup(createElement(table.AuditTable, {
    items: [{ ...entry, detalles: { umbral: .75, text: "<script>alert(1)</script>" } }], admin,
  }));
  assert.ok(html.includes("24/01/2026"));
  assert.ok(html.includes("admin@example.com"));
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(!html.includes("<script>"));
  assert.ok(!html.includes("0,70"));
});
