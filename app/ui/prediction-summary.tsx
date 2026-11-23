import type { Prediction } from "../lib/prediction";

export function PredictionSummary({ prediction }: { prediction: Prediction }) {
  if (prediction.origenDecision === "reglas") return <p>Detectada por regla crítica. No se consultó el modelo de IA.</p>;
  return <p>Riesgo: {new Intl.NumberFormat("es-CO", { maximumFractionDigits: 4 }).format(prediction.puntajeRiesgo)} · Modelo: {prediction.versionModelo}</p>;
}
