export type RuleSnapshot = {
  id: string; nombre: string; tipo: string; parametros: Record<string, unknown>;
  severidad: "informativa" | "alta" | "critica";
};
export type Prediction = {
  origenDecision: "modelo"; resultado: "Sospechosa" | "Sin alerta";
  puntajeRiesgo: number; versionModelo: string; umbralAplicado?: number;
  reglasActivadas: RuleSnapshot[];
} | {
  origenDecision: "reglas"; resultado: "Sospechosa";
  puntajeRiesgo: null; versionModelo: null; umbralAplicado: null;
  reglasActivadas: RuleSnapshot[];
};

const probability = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1;

export function parsePrediction(value: unknown, requireDetails = false): Prediction | null {
  if (value === null) return null;
  if (!value || typeof value !== "object") throw new Error("Invalid prediction");
  const item = value as Record<string, unknown>;
  // Old model decisions may omit the discriminator, never infer rules from nulls.
  const origin = item.origenDecision === undefined ? "modelo" : item.origenDecision;
  if (origin !== "modelo" && origin !== "reglas") throw new Error("Invalid decision origin");
  const rawRules = item.reglasActivadas;
  if ((requireDetails || origin === "reglas" || rawRules !== undefined) && !Array.isArray(rawRules)) throw new Error("Invalid rule snapshots");
  const reglasActivadas: RuleSnapshot[] = (Array.isArray(rawRules) ? rawRules : []).map((rule: unknown) => {
    if (!rule || typeof rule !== "object") throw new Error("Invalid rule snapshot");
    const snapshot = rule as RuleSnapshot;
    if (typeof snapshot.id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(snapshot.id) ||
      typeof snapshot.nombre !== "string" || !snapshot.nombre.trim() || typeof snapshot.tipo !== "string" ||
      !["informativa", "alta", "critica"].includes(snapshot.severidad) || !snapshot.parametros ||
      typeof snapshot.parametros !== "object" || Array.isArray(snapshot.parametros)) throw new Error("Invalid rule snapshot");
    return { id: snapshot.id, nombre: snapshot.nombre, tipo: snapshot.tipo, parametros: snapshot.parametros, severidad: snapshot.severidad };
  });
  if (origin === "reglas") {
    if (item.resultado !== "Sospechosa" || item.puntajeRiesgo !== null || item.versionModelo !== null ||
      item.umbralAplicado !== null || !reglasActivadas.some((rule) => rule.severidad === "critica")) throw new Error("Invalid rules decision");
    return { origenDecision: "reglas", resultado: "Sospechosa", puntajeRiesgo: null, versionModelo: null, umbralAplicado: null, reglasActivadas };
  }
  if (!["Sospechosa", "Sin alerta"].includes(item.resultado as string) || !probability(item.puntajeRiesgo) ||
    typeof item.versionModelo !== "string" || !item.versionModelo.trim() ||
    ((requireDetails || item.umbralAplicado !== undefined) && !probability(item.umbralAplicado))) throw new Error("Invalid model prediction");
  return { origenDecision: "modelo", resultado: item.resultado as "Sospechosa" | "Sin alerta", puntajeRiesgo: item.puntajeRiesgo,
    versionModelo: item.versionModelo, ...(item.umbralAplicado !== undefined ? { umbralAplicado: item.umbralAplicado as number } : {}), reglasActivadas };
}
