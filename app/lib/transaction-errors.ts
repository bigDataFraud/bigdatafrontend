import "server-only";

import { ApiError } from "./admin-api";

export function transactionErrorMessage(error: unknown) {
  const status = error instanceof ApiError ? error.status : undefined;
  if (status === 400 && error instanceof ApiError) {
    switch (error.reason) {
      case "CLIENTE_NO_ASOCIADO": return "Tu cuenta no tiene un cliente asociado. Un administrador debe asignarlo en Usuarios → Editar y guardar los cambios.";
      case "CATEGORIA_NO_PERMITIDA": return "La categoría del comercio seleccionado no está permitida por el backend. Selecciona otro comercio o solicita al administrador corregir su categoría.";
      case "CANAL_INVALIDO": return "El backend rechazó el canal seleccionado. Actualiza la página y elige Físico, Tarjeta, En línea, Punto de venta u Otro.";
      case "MONTO_INVALIDO": return "El backend rechazó el monto. Debe ser mayor que 0, hasta 500.000.000 COP y tener máximo dos decimales.";
      case "COMERCIO_INVALIDO": return "El backend rechazó el identificador del comercio. Actualiza el catálogo y vuelve a seleccionarlo.";
      case "CANAL_NO_ADMITIDO": return "La API que recibe las transacciones no admite el campo canal. Verifica que se haya compilado y reiniciado la versión actualizada del backend.";
    }
  }
  return status === 401 ? "La sesión ha vencido. Vuelve a iniciar sesión." :
    status === 403 ? "Esta función está disponible únicamente para usuarios finales." :
    status === 400 ? "El backend rechazó los datos de la transacción. Revisa el comercio, el monto y el canal. Este error no confirma que falte una asociación de cliente." :
    status === 404 ? "El recurso no existe o no pertenece a tu cliente." :
    status === 409 ? "La asociación o el estado cambió. Actualiza la página antes de repetir la operación." :
    status === 413 ? "El archivo supera el límite de 5 MiB." :
    status === 429 ? "Demasiadas solicitudes. Espera antes de volver a consultar." :
    "No pudimos confirmar la operación. Actualiza antes de volver a registrar o reenviar para evitar duplicados.";
}

export function transactionErrorResponse(error: unknown) {
  const status = error instanceof ApiError ? error.status : 503;
  return Response.json({ message: transactionErrorMessage(error) }, {
    status,
    headers: { "Cache-Control": "no-store", ...(status === 429 ? { "Retry-After": error instanceof ApiError ? error.retryAfter ?? "60" : "60" } : {}) },
  });
}
