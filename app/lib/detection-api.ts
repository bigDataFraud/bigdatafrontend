import "server-only";

import { apiRequest } from "./admin-api";
import { parseRules, parseThreshold } from "./detection";

export async function getDetectionConfig(token: string) {
  const [threshold, rules] = await Promise.all([
    apiRequest("/admin/umbral", token),
    apiRequest("/admin/reglas", token),
  ]);
  return { threshold: parseThreshold(threshold), rules: parseRules(rules) };
}
