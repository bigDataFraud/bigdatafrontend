import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const require = createRequire(import.meta.url);
function load(path, dependencies = {}) {
  const { outputText } = ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  });
  const context = { exports: {}, URLSearchParams, require: (name) => {
    if (name in dependencies) return dependencies[name];
    if (name === "react/jsx-runtime") return require(name);
    throw new Error(`Unexpected import ${name}`);
  } };
  vm.runInNewContext(outputText, context);
  return context.exports;
}

const predictions = load("../app/lib/prediction.ts");
const cases = load("../app/lib/cases.ts", { "./prediction": predictions });
const transactions = load("../app/lib/transactions.ts", { "./prediction": predictions, "./cases": cases });
const clientId = "22222222-2222-4222-8222-222222222222";
const merchantId = "33333333-3333-4333-8333-333333333333";
const ruleId = "44444444-4444-4444-8444-444444444444";
const rulesDecision = {
  origenDecision: "reglas", resultado: "Sospechosa", puntajeRiesgo: null, versionModelo: null, umbralAplicado: null,
  reglasActivadas: [{ id: ruleId, nombre: "Monto elevado", tipo: "MONTO_MAYOR", parametros: { valor: 1000000 }, severidad: "critica" }],
};
const modelDecision = { origenDecision: "modelo", resultado: "Sin alerta", puntajeRiesgo: 0.2, versionModelo: "v1", umbralAplicado: 0.5, reglasActivadas: [] };
const transaction = { id: "TX-0000001", clienteId: clientId, comercioId: merchantId, monto: "2000000.00", fechaHora: "2026-11-22T10:00:00-05:00", categoria: "shopping_net", canal: "en_linea", origen: "manual", estadoAnalisis: "analizada", errorAnalisis: null,
  comercio: { id: merchantId, nombre: "Tienda", categoria: "shopping_net" }, prediccion: rulesDecision, caso: null };
const caseDetail = { id: "55555555-5555-4555-8555-555555555555", transaccionId: transaction.id, estado: "Abierto", resolucion: null, comentario: null, operadorId: null, revisadoEn: null, creadoEn: transaction.fechaHora, transaccion: transaction };

test("transaction pages accept critical rule decisions without score, threshold or AI version", () => {
  const data = transactions.parseTransactionsPage({ items: [transaction], total: 1, page: 1, limit: 20 });
  const item = data.items[0];
  assert.equal(item.prediccion.origenDecision, "reglas");
  assert.equal(item.prediccion.puntajeRiesgo, null);
  assert.equal(item.prediccion.versionModelo, null);
  assert.equal(item.prediccion.umbralAplicado, null);
  assert.equal(item.prediccion.reglasActivadas[0].id, ruleId);
  assert.equal(transactions.transactionOutcome(item), "Sospechosa");
  assert.equal(transactions.canRetry(item), false);
});

test("polling can move from pending to a valid rules decision without breaking the list", () => {
  const pending = transactions.parseTransaction({ ...transaction, estadoAnalisis: "pendiente", prediccion: null });
  assert.equal(transactions.transactionOutcome(pending), "Pendiente");
  assert.equal(transactions.parseTransaction(transaction).estadoAnalisis, "analizada");
});

test("operator case lists and details accept and retain the historical critical rule snapshot", () => {
  const data = cases.parseCasesPage({ items: [caseDetail], total: 1, page: 1, limit: 20 });
  const decision = data.items[0].transaccion.prediccion;
  assert.equal(decision.origenDecision, "reglas");
  assert.equal(decision.reglasActivadas[0].nombre, "Monto elevado");
  assert.equal(decision.puntajeRiesgo, null);
  assert.equal(cases.parseCaseDetail(caseDetail).transaccion.prediccion.versionModelo, null);
});

test("model predictions remain validated and older model responses are compatible", () => {
  assert.equal(predictions.parsePrediction(modelDecision, true).puntajeRiesgo, 0.2);
  const legacy = { ...modelDecision };
  delete legacy.origenDecision;
  assert.equal(predictions.parsePrediction(legacy, true).origenDecision, "modelo");
  assert.equal(predictions.parsePrediction({ resultado: "Sin alerta", puntajeRiesgo: 0, versionModelo: "v1" }).puntajeRiesgo, 0);
  assert.equal(predictions.parsePrediction(null), null);
  for (const invalid of [{ puntajeRiesgo: null }, { puntajeRiesgo: 1.2 }, { puntajeRiesgo: NaN }, { versionModelo: null }, { versionModelo: "" }, { umbralAplicado: null }, { origenDecision: "unknown" }]) {
    assert.throws(() => predictions.parsePrediction({ ...modelDecision, ...invalid }, true));
  }
});

test("null values do not bypass validation unless this is a coherent critical rule decision", () => {
  for (const invalid of [
    { origenDecision: undefined }, { resultado: "Sin alerta" }, { puntajeRiesgo: 0 },
    { versionModelo: "v1" }, { umbralAplicado: 0.5 }, { reglasActivadas: [] },
    { reglasActivadas: [{ ...rulesDecision.reglasActivadas[0], severidad: "alta" }] },
    { reglasActivadas: [{ ...rulesDecision.reglasActivadas[0], id: "bad" }] },
  ]) assert.throws(() => predictions.parsePrediction({ ...rulesDecision, ...invalid }));
});

test("user details label rules explicitly and never display a fabricated model or zero risk", () => {
  const { PredictionSummary } = load("../app/ui/prediction-summary.tsx");
  const html = renderToStaticMarkup(createElement(PredictionSummary, { prediction: predictions.parsePrediction(rulesDecision) }));
  assert.match(html, /Detectada por regla crítica/);
  assert.match(html, /No se consultó/);
  assert.doesNotMatch(html, /Riesgo:|Modelo:|0%|null/);
  const model = renderToStaticMarkup(createElement(PredictionSummary, { prediction: predictions.parsePrediction(modelDecision) }));
  assert.match(model, /Modelo: v1/);
});

test("end-user case verdict displays the resolution, date and operator comment", () => {
  const { CaseVerdict } = load("../app/ui/user/case-verdict.tsx", {
    "../../lib/cases": cases,
    "../../lib/transactions": transactions,
  });
  const closed = { ...caseDetail, estado: "Cerrado", resolucion: "Falso positivo", comentario: "Compra verificada con el cliente",
    operadorId: "66666666-6666-4666-8666-666666666666", revisadoEn: "2026-11-22T13:00:00-05:00" };
  const html = renderToStaticMarkup(createElement(CaseVerdict, { caso: closed }));
  assert.match(html, /Falso positivo/);
  assert.match(html, /Comentario del operador/);
  assert.match(html, /Compra verificada con el cliente/);
  assert.match(html, /2026/);
  assert.doesNotMatch(html, /66666666-6666-4666-8666-666666666666/);

  const open = renderToStaticMarkup(createElement(CaseVerdict, { caso: caseDetail }));
  assert.match(open, /En revisión/);
  assert.doesNotMatch(open, /Comentario del operador/);

  const none = renderToStaticMarkup(createElement(CaseVerdict, { caso: null }));
  assert.match(none, /Sin caso/);
});

test("operator rule evidence shows historical snapshots without formatting a null threshold", () => {
  const { TriggeredRules } = load("../app/ui/operator/triggered-rules.tsx", {
    "../admin/severity-badge": { SeverityBadge: () => null },
    "../app-icon": { Icon: () => null },
  });
  const html = renderToStaticMarkup(createElement(TriggeredRules, { prediction: predictions.parsePrediction(rulesDecision, true) }));
  assert.match(html, /Monto elevado/);
  assert.match(html, /Detectada por regla crítica/);
  assert.doesNotMatch(html, /Modelo:|Umbral aplicado:|0%|null/);
});
