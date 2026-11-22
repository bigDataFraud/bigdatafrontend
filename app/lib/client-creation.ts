export function colombiaToday(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function clientPayload(data: FormData, now = new Date()) {
  const text = (name: string, max: number) => {
    const value = data.get(name);
    if (typeof value !== "string" || !value.trim() || value.trim().length > max) throw new Error("Completa los campos de texto respetando sus límites.");
    return value.trim();
  };
  const coordinate = (name: string, min: number, max: number) => {
    const raw = data.get(name);
    if (typeof raw !== "string" || !/^[+-]?(?:\d+(?:[.,]\d+)?|[.,]\d+)$/.test(raw.trim())) throw new Error("Ingresa coordenadas numéricas válidas.");
    const value = Number(raw.trim().replace(",", "."));
    if (!Number.isFinite(value) || value < min || value > max) throw new Error("La latitud debe estar entre -90 y 90 y la longitud entre -180 y 180.");
    return value;
  };
  const genero = data.get("genero");
  if (genero !== "M" && genero !== "F") throw new Error("Selecciona el género según las opciones M/F del contrato.");
  const fechaNacimiento = data.get("fechaNacimiento");
  if (typeof fechaNacimiento !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(fechaNacimiento) ||
    !Number.isFinite(Date.parse(`${fechaNacimiento}T12:00:00Z`)) ||
    new Date(`${fechaNacimiento}T12:00:00Z`).toISOString().slice(0, 10) !== fechaNacimiento ||
    fechaNacimiento > colombiaToday(now)) throw new Error("La fecha de nacimiento debe ser real y no futura en Colombia.");
  return {
    nombre: text("nombre", 120), apellido: text("apellido", 120), genero,
    ocupacion: text("ocupacion", 200), fechaNacimiento, ciudad: text("ciudad", 120),
    estado: text("estado", 120), lat: coordinate("lat", -90, 90), long: coordinate("long", -180, 180),
  };
}
