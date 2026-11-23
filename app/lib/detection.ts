export type RuleType = "MONTO_MAYOR" | "RATIO_PROMEDIO_30D_MAYOR" | "PRIMERA_CATEGORIA";
export type RuleSeverity = "informativa" | "alta" | "critica";
export const ruleTypeLabels: Record<RuleType, string> = {
  MONTO_MAYOR: "Monto mayor",
  RATIO_PROMEDIO_30D_MAYOR: "Múltiplo del promedio de 30 días",
  PRIMERA_CATEGORIA: "Primera vez en una categoría",
};
export const ruleSeverityLabels: Record<RuleSeverity, string> = {
  informativa: "Informativa", alta: "Alta", critica: "Crítica",
};
export type DetectionRule = {
  id: string;
  nombre: string;
  tipo: RuleType;
  parametros: { valor?: number };
  severidad: RuleSeverity;
  activa: boolean;
};

export function isRuleId(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export function newRulePayload(data: FormData): Omit<DetectionRule, "id"> {
  const rawName = data.get("nombre");
  if (typeof rawName !== "string" || !rawName.trim() || rawName.trim().length > 120) throw new Error("Ingresa un nombre de entre 1 y 120 caracteres.");
  const tipo = data.get("tipo");
  if (typeof tipo !== "string" || !Object.hasOwn(ruleTypeLabels, tipo)) throw new Error("Selecciona un tipo de regla válido.");
  const severidad = data.get("severidad");
  if (typeof severidad !== "string" || !Object.hasOwn(ruleSeverityLabels, severidad)) throw new Error("Selecciona una severidad válida.");
  const active = data.get("activa");
  if (active !== "true" && active !== "false") throw new Error("El estado de la regla no es válido.");
  const parametros: { valor?: number } = {};
  if (tipo !== "PRIMERA_CATEGORIA") {
    const rawValue = data.get("valor");
    if (typeof rawValue !== "string" || !/^(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(rawValue.trim())) throw new Error("Ingresa un valor numérico mayor que 0, sin separadores de miles.");
    const valor = Number(rawValue.trim().replace(",", "."));
    if (!Number.isFinite(valor) || valor <= 0) throw new Error("El valor debe ser un número finito mayor que 0.");
    parametros.valor = valor;
  }
  return { nombre: rawName.trim(), tipo: tipo as RuleType, parametros, severidad: severidad as RuleSeverity, activa: active === "true" };
}

export function parseThreshold(value: unknown): number {
  if (!value || typeof value !== "object" || !("umbral" in value) ||
    typeof value.umbral !== "number" || !Number.isFinite(value.umbral) || value.umbral < 0 || value.umbral > 1) {
    throw new Error("Invalid threshold response");
  }
  return value.umbral;
}

export function parseRule(value: unknown): DetectionRule {
  if (!value || typeof value !== "object") throw new Error("Invalid rule response");
  const rule = value as DetectionRule;
  if (!isRuleId(rule.id) || typeof rule.nombre !== "string" || !rule.nombre.trim() || rule.nombre.length > 120 ||
    !["MONTO_MAYOR", "RATIO_PROMEDIO_30D_MAYOR", "PRIMERA_CATEGORIA"].includes(rule.tipo) ||
    !["informativa", "alta", "critica"].includes(rule.severidad) || typeof rule.activa !== "boolean" ||
    !rule.parametros || typeof rule.parametros !== "object" || Array.isArray(rule.parametros) ||
    Object.keys(rule.parametros).some((key) => key !== "valor") ||
    (rule.parametros.valor !== undefined && (typeof rule.parametros.valor !== "number" || !Number.isFinite(rule.parametros.valor) || rule.parametros.valor <= 0)) ||
    (rule.tipo !== "PRIMERA_CATEGORIA" && rule.parametros.valor === undefined)) {
    throw new Error("Invalid rule response");
  }
  // Select only the public contract; Prisma metadata must never enter a PUT body.
  return { id: rule.id, nombre: rule.nombre, tipo: rule.tipo, parametros: rule.parametros, severidad: rule.severidad, activa: rule.activa };
}

export function parseRules(value: unknown): DetectionRule[] {
  if (!Array.isArray(value)) throw new Error("Invalid rules response");
  return value.map(parseRule);
}

export function ruleDescription(rule: DetectionRule): string {
  const number = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 10 });
  switch (rule.tipo) {
    case "MONTO_MAYOR": return `Transacción por monto alto (> ${number.format(rule.parametros.valor!)} COP).`;
    case "RATIO_PROMEDIO_30D_MAYOR": return `Monto superior a ${number.format(rule.parametros.valor!)} veces el promedio del cliente de los últimos 30 días.`;
    case "PRIMERA_CATEGORIA": return "Primera transacción del cliente en una categoría de comercio.";
  }
}
