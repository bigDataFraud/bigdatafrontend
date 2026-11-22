export type Metrics = {
  zonaHoraria: string;
  total: number;
  estados: { estadoAnalisis: string; _count: number }[];
  resultados: { resultado: string; _count: number }[];
  casos: { estado: string; resolucion: string | null; _count: number }[];
  montoTotalCOP: string;
};

export type ModelVersion = { version: string; activa: boolean; creadoEn: string };
export type DateRange = { desde: string; hasta: string };
export type DailyAlerts = { date: string; count: number };

export function defaultRange(now = new Date()): DateRange {
  const today = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(now);
  return { desde: `${today.slice(0, 7)}-01`, hasta: today };
}

function validDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(`${value}T12:00:00Z`)) &&
    new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) === value;
}

export function validateRange(range: DateRange): string | null {
  if (!validDate(range.desde) || !validDate(range.hasta)) return "Selecciona dos fechas válidas.";
  if (range.desde > range.hasta) return "La fecha inicial no puede ser posterior a la final.";
  if (rangeDates(range).length > 31) return "Selecciona un período de hasta 31 días para consultar la evolución diaria.";
  return null;
}

export function rangeDates({ desde, hasta }: DateRange): string[] {
  const dates: string[] = [];
  const day = new Date(`${desde}T12:00:00Z`);
  // Bound work even when a URL contains a maliciously large date range.
  while (Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) <= hasta && dates.length <= 31) {
    dates.push(day.toISOString().slice(0, 10));
    day.setUTCDate(day.getUTCDate() + 1);
  }
  return dates;
}

export function summarizeMetrics(metrics: Metrics) {
  const analyzed = metrics.estados.filter((group) => group.estadoAnalisis === "analizada").reduce((sum, group) => sum + group._count, 0);
  const alerts = metrics.resultados.filter((group) => group.resultado === "Sospechosa").reduce((sum, group) => sum + group._count, 0);
  const resolved = (resolution: string) => metrics.casos
    .filter((group) => group.estado === "Cerrado" && group.resolucion === resolution)
    .reduce((sum, group) => sum + group._count, 0);
  return {
    analyzed, alerts,
    rate: analyzed ? alerts / analyzed * 100 : null,
    confirmed: resolved("Fraude confirmado"),
    falsePositives: resolved("Falso positivo"),
  };
}

export function parseMetrics(value: unknown): Metrics {
  const isCount = (v: unknown) => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
  if (!value || typeof value !== "object") throw new Error("Invalid metrics response");
  const data = value as Metrics;
  if (typeof data.zonaHoraria !== "string" || !isCount(data.total) || typeof data.montoTotalCOP !== "string" ||
    !Array.isArray(data.estados) || !data.estados.every((v) => v && typeof v.estadoAnalisis === "string" && isCount(v._count)) ||
    !Array.isArray(data.resultados) || !data.resultados.every((v) => v && typeof v.resultado === "string" && isCount(v._count)) ||
    !Array.isArray(data.casos) || !data.casos.every((v) => v && typeof v.estado === "string" && (v.resolucion === null || typeof v.resolucion === "string") && isCount(v._count))) {
    throw new Error("Invalid metrics response");
  }
  return data;
}
